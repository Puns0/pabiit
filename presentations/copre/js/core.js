/* ==========================================================================
   Core Deck Engine — Strict One-Gesture-One-Slide Paging
   Classic script (no ES modules) for offline file:// compatibility.
   ========================================================================== */
(function () {
  window.Slides = window.Slides || {};

  var ANIM_DURATION = 650;
  var LOCK_DURATION = 700;
  var WHEEL_QUIET_MS = 120;
  var WHEEL_MIN_DELTA = 4;
  var TOUCH_SWIPE_PX = 40;
  var SAFETY_DELAY_MS = 200;

  var allSlides = [];
  var liteMode = false;
  var currentIndex = 0;
  var currentSlideId = 's00';
  var initializedSet = new Set();
  var activeSet = new Set();
  var readyForHashSync = false;

  // Scroll & paging lock state
  var animRafId = null;
  var isAnimating = false;
  var lockUntil = 0;
  var inertiaGateActive = false;
  var lastWheelTime = 0;
  var lastWheelDelta = 0;
  var safetyTimer = null;
  var resizeTimer = null;
  var debugMode = (function () {
    try {
      return new URLSearchParams(window.location.search).get('debug') === '1';
    } catch (e) {
      return false;
    }
  })();

  // Touch state
  var touchStartY = 0;
  var touchStartX = 0;
  var touchStartTime = 0;
  var touchTarget = null;
  var touchHandled = false;

  // Numeric jump buffer
  var numBuffer = '';
  var numTimer = null;

  // DOM refs
  var topProgressEl = null;
  var overviewOverlayEl = null;
  var overviewGridEl = null;
  var helpOverlayEl = null;
  var speakerCueEl = null;
  var speakerCueBodyEl = null;
  var speakerCueTitleEl = null;
  var jumpIndicatorEl = null;
  var ariaLiveEl = null;
  var reduceMotionBtn = null;
  var reduceMotionStateEl = null;

  function isReducedMotion() {
    return (
      document.documentElement.classList.contains('reduce-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  // Exact cubic-bezier(0.2, 0.7, 0.2, 1.0)
  function easeEntrance(p) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    var t = p;
    for (var i = 0; i < 6; i++) {
      var u = 1 - t;
      var x = 3 * u * u * t * 0.2 + 3 * u * t * t * 0.2 + t * t * t;
      var dx = 0.6 * u * u + 1.2 * u * t * (0.2 - 0.2) + 3 * t * t * (1 - 0.2);
      // Simplified derivative for x1=0.2, x2=0.2: 0.6 - 1.2*t + 3*t^2
      dx = 0.6 - 1.2 * t + 3 * t * t;
      t = t - (x - p) / dx;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
    }
    var u2 = 1 - t;
    return 3 * u2 * u2 * t * 0.7 + 3 * u2 * t * t * 1.0 + t * t * t;
  }

  function getVisibleSlides() {
    return allSlides.filter(function (slide) {
      return !liteMode || !slide.hasAttribute('data-optional');
    });
  }

  function getSlideById(id) {
    return allSlides.find(function (s) {
      return s.id === id;
    }) || null;
  }

  function getCurrentSlide() {
    var visible = getVisibleSlides();
    return visible[currentIndex] || visible[0] || null;
  }

  function getFreeSlideBounds(slide) {
    var top = slide.offsetTop;
    var bottom = Math.max(top, top + slide.offsetHeight - window.innerHeight);
    return { top: top, bottom: bottom };
  }

  function isOverlayOpen() {
    return Boolean(
      (helpOverlayEl && !helpOverlayEl.hidden) ||
      (overviewOverlayEl && !overviewOverlayEl.hidden)
    );
  }

  function isPagingLocked(now) {
    return isAnimating || now < lockUntil;
  }

  function startPagingLock(now) {
    lockUntil = Math.max(lockUntil, now + LOCK_DURATION);
    inertiaGateActive = true;
  }

  function announce(message) {
    if (ariaLiveEl) {
      ariaLiveEl.textContent = message || '';
    }
  }

  function setReduceMotion(enabled) {
    document.documentElement.classList.toggle('reduce-motion', !!enabled);
    if (reduceMotionBtn) {
      reduceMotionBtn.setAttribute('aria-checked', enabled ? 'true' : 'false');
    }
    if (reduceMotionStateEl) {
      reduceMotionStateEl.textContent = enabled ? 'ON' : 'OFF';
    }
  }

  function updateSectionNumbers() {
    var visible = getVisibleSlides();
    var contentSlides = visible.filter(function (s) {
      return Boolean(s.querySelector('[data-sec-label]'));
    });
    var totalStr = String(contentSlides.length).padStart(2, '0');

    var index = 0;
    allSlides.forEach(function (slide) {
      var secEl = slide.querySelector('[data-sec-label]');
      if (!secEl) return;
      if (liteMode && slide.hasAttribute('data-optional')) return;
      index += 1;
      secEl.textContent = 'SEC ' + String(index).padStart(2, '0') + ' / ' + totalStr;
    });

    document.querySelectorAll('.lite-badge').forEach(function (badge) {
      badge.hidden = !liteMode;
    });
    document.querySelectorAll('[data-optional-dot]').forEach(function (dot) {
      dot.hidden = liteMode;
    });
    document.querySelectorAll('.overview-card[data-optional]').forEach(function (card) {
      card.hidden = liteMode;
    });
  }

  function buildProgressDots() {
    var dotContainers = document.querySelectorAll('.slide-footer .progress-dots');
    dotContainers.forEach(function (container) {
      container.innerHTML = '';
      allSlides.forEach(function (slide, idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'progress-dot';
        btn.dataset.target = slide.id;
        if (slide.hasAttribute('data-optional')) {
          btn.dataset.optionalDot = 'true';
        }
        var title = slide.dataset.title || slide.id;
        btn.title = idx + ' · ' + title;
        btn.setAttribute('aria-label', 'Go to slide ' + idx + ': ' + title);
        btn.addEventListener('click', function (e) {
          goToSlide(slide.id);
          if (e.detail > 0) btn.blur();
        });
        container.appendChild(btn);
      });
    });
  }

  function buildOverviewGrid() {
    if (!overviewGridEl) return;
    overviewGridEl.innerHTML = '';
    allSlides.forEach(function (slide, idx) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'overview-card';
      card.dataset.target = slide.id;
      if (slide.hasAttribute('data-optional')) {
        card.dataset.optional = 'true';
      }

      var hasSecHeader = Boolean(slide.querySelector('[data-sec-label]'));
      var num = document.createElement('span');
      num.className = 'overview-card-num';
      num.textContent = (idx === 0
        ? '00 · COVER'
        : (!hasSecHeader ? String(idx).padStart(2, '0') + ' · CLOSING' : 'SEC ' + String(idx).padStart(2, '0'))) +
        (slide.hasAttribute('data-optional') ? ' [OPTIONAL]' : '');

      var title = document.createElement('span');
      title.className = 'overview-card-title';
      title.textContent = slide.dataset.title || slide.id;

      card.appendChild(num);
      card.appendChild(title);
      card.addEventListener('click', function () {
        closeOverlays();
        goToSlide(slide.id);
      });
      overviewGridEl.appendChild(card);
    });
  }

  function updateTopProgress() {
    if (!topProgressEl) return;
    var visible = getVisibleSlides();
    var minFrac = visible.length > 0 ? 1 / visible.length : 0.05;
    var maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    var scrollFrac = Math.min(1, Math.max(minFrac, window.scrollY / maxScroll));
    var slideFrac = visible.length > 0 ? (currentIndex + 1) / visible.length : 1;
    var cur = getCurrentSlide();
    var frac = (isAnimating || (cur && cur.hasAttribute('data-scroll-free'))) ? scrollFrac : slideFrac;
    topProgressEl.style.transform = 'scaleX(' + Math.min(1, Math.max(0.02, frac)).toFixed(4) + ')';
  }

  function updateSpeakerCues() {
    if (!speakerCueEl || !speakerCueBodyEl || !speakerCueTitleEl) return;
    var slide = getCurrentSlide();
    if (!slide) return;
    speakerCueTitleEl.textContent = 'SPEAKER CUES · ' + slide.id.toUpperCase();
    var raw = (slide.dataset.speakerCues || '').trim();
    if (!raw) {
      speakerCueBodyEl.textContent = 'No cues yet';
      return;
    }
    var lines = raw.split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    if (lines.length <= 1) {
      speakerCueBodyEl.textContent = raw;
    } else {
      var ul = document.createElement('ul');
      ul.style.margin = '0';
      ul.style.paddingLeft = '1.2rem';
      lines.forEach(function (line) {
        var li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      });
      speakerCueBodyEl.innerHTML = '';
      speakerCueBodyEl.appendChild(ul);
    }
  }

  function updateUIState() {
    allSlides.forEach(function (s) {
      s.classList.toggle('is-current', s.id === currentSlideId);
    });

    document.querySelectorAll('.progress-dot').forEach(function (dot) {
      var isCur = dot.dataset.target === currentSlideId;
      dot.classList.toggle('is-current', isCur);
      if (isCur) {
        dot.setAttribute('aria-current', 'step');
      } else {
        dot.removeAttribute('aria-current');
      }
    });

    document.querySelectorAll('.overview-card').forEach(function (card) {
      card.classList.toggle('is-current', card.dataset.target === currentSlideId);
    });

    updateTopProgress();
    updateSpeakerCues();
    if (debugMode) {
      window.requestAnimationFrame(function () {
        var cur = getCurrentSlide();
        if (cur) checkSlideFit(cur, true);
      });
    }
  }

  function syncHash(id) {
    if (!readyForHashSync || !id) return;
    var targetHash = '#' + id;
    if (window.location.hash !== targetHash) {
      try {
        history.replaceState(null, '', targetHash);
      } catch (err) {
        // Ignore on restricted file:// environments
      }
    }
  }

  function cancelScrollAnim() {
    if (animRafId !== null) {
      window.cancelAnimationFrame(animRafId);
      animRafId = null;
    }
    isAnimating = false;
  }

  function animateScrollTo(targetY, instant, onDone) {
    cancelScrollAnim();
    if (safetyTimer) {
      window.clearTimeout(safetyTimer);
      safetyTimer = null;
    }

    var startY = window.scrollY;
    var deltaY = targetY - startY;

    if (instant || isReducedMotion() || Math.abs(deltaY) < 1) {
      window.scrollTo(0, targetY);
      updateTopProgress();
      if (onDone) onDone();
      return;
    }

    isAnimating = true;
    var startTime = performance.now();

    function tick(now) {
      var elapsed = now - startTime;
      var progress = Math.min(1, Math.max(0, elapsed / ANIM_DURATION));
      var eased = easeEntrance(progress);
      window.scrollTo(0, Math.round(startY + deltaY * eased));
      updateTopProgress();

      if (progress < 1) {
        animRafId = window.requestAnimationFrame(tick);
      } else {
        animRafId = null;
        isAnimating = false;
        window.scrollTo(0, targetY);
        updateTopProgress();
        if (onDone) onDone();
      }
    }

    animRafId = window.requestAnimationFrame(tick);
  }

  // Single authoritative paging function
  function goTo(index, options) {
    var opts = options || {};
    var visible = getVisibleSlides();
    if (!visible.length) return false;

    var clamped = Math.max(0, Math.min(visible.length - 1, index));
    var target = visible[clamped];
    if (!target) return false;

    var instant = !!opts.instant;
    var prevIndex = currentIndex;
    currentIndex = clamped;
    currentSlideId = target.id;

    var targetY = target.offsetTop;
    if (target.hasAttribute('data-scroll-free')) {
      var bounds = getFreeSlideBounds(target);
      var enterFromBottom = opts.landAtBottom === true || (opts.landAtBottom !== false && opts.fromBelow === true && prevIndex > clamped);
      targetY = enterFromBottom ? bounds.bottom : bounds.top;
    }

    if (!instant) {
      startPagingLock(performance.now());
    }

    syncHash(target.id);
    updateUIState();
    animateScrollTo(targetY, instant);
    return true;
  }

  function goToSlide(id, instant) {
    var visible = getVisibleSlides();
    var idx = visible.findIndex(function (s) { return s.id === id; });
    if (idx < 0) return false;
    return goTo(idx, { instant: !!instant });
  }

  function stepSlide(delta, useFreeInnerScroll) {
    var visible = getVisibleSlides();
    if (!visible.length) return false;
    var cur = visible[currentIndex];
    if (!cur) return false;

    var now = performance.now();
    if (isPagingLocked(now)) return false;

    if (useFreeInnerScroll && cur.hasAttribute('data-scroll-free')) {
      var mod = window.Slides[cur.id];
      if (mod && typeof mod.stepKey === 'function' && mod.stepKey(delta > 0 ? 1 : -1)) {
        return true;
      }

      var bounds = getFreeSlideBounds(cur);
      var eps = 2;
      var stepPx = Math.round(window.innerHeight * 0.8);

      if (delta > 0 && window.scrollY < bounds.bottom - eps) {
        var nextY = Math.min(bounds.bottom, window.scrollY + stepPx);
        startPagingLock(now);
        animateScrollTo(nextY, false);
        return true;
      }
      if (delta < 0 && window.scrollY > bounds.top + eps) {
        var prevY = Math.max(bounds.top, window.scrollY - stepPx);
        startPagingLock(now);
        animateScrollTo(prevY, false);
        return true;
      }
    }

    var nextIdx = currentIndex + (delta > 0 ? 1 : -1);
    if (nextIdx < 0 || nextIdx >= visible.length) return false;
    return goTo(nextIdx, {
      instant: false,
      landAtBottom: delta < 0
    });
  }

  function revealElements(slideEl) {
    var items = slideEl.querySelectorAll('[data-reveal]');
    items.forEach(function (el, i) {
      el.style.setProperty('--reveal-index', String(i));
      el.classList.add('is-revealed');
    });
  }

  function hideRevealElements(slideEl) {
    var items = slideEl.querySelectorAll('[data-reveal]');
    items.forEach(function (el) {
      el.classList.remove('is-revealed');
    });
  }

  // IntersectionObserver drives init/pause/resume and data-reveal ONLY
  function setupSlideObserver() {
    if (!('IntersectionObserver' in window)) {
      allSlides.forEach(function (slide) {
        var mod = window.Slides[slide.id];
        if (mod && typeof mod.init === 'function' && !initializedSet.has(slide.id)) {
          initializedSet.add(slide.id);
          mod.init(slide);
        }
        revealElements(slide);
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var slide = entry.target;
          var id = slide.id;
          var viewportCoverage = entry.intersectionRect.height / Math.max(window.innerHeight, 1);
          var isVisible = entry.isIntersecting && (entry.intersectionRatio >= 0.4 || viewportCoverage >= 0.4);
          var mod = window.Slides[id];

          if (isVisible) {
            if (!activeSet.has(id)) {
              activeSet.add(id);
              slide.classList.add('is-active');
              if (!initializedSet.has(id)) {
                initializedSet.add(id);
                if (mod && typeof mod.init === 'function') {
                  try {
                    mod.init(slide);
                  } catch (err) {
                    console.error('[' + id + '] init failed:', err);
                  }
                }
              } else if (mod && typeof mod.resume === 'function') {
                try {
                  mod.resume();
                } catch (err) {
                  console.error('[' + id + '] resume failed:', err);
                }
              }
              revealElements(slide);
            }
          } else {
            if (activeSet.has(id)) {
              activeSet.delete(id);
              slide.classList.remove('is-active');
              if (mod && typeof mod.pause === 'function') {
                try {
                  mod.pause();
                } catch (err) {
                  console.error('[' + id + '] pause failed:', err);
                }
              }
              if (slide.hasAttribute('data-replay')) {
                hideRevealElements(slide);
              }
            }
          }
        });
      },
      { threshold: [0, 0.15, 0.4, 0.65] }
    );

    allSlides.forEach(function (slide) {
      observer.observe(slide);
    });
  }

  function normalizeWheelDeltaY(e) {
    var dy = e.deltaY || 0;
    if (e.deltaMode === 1) {
      dy *= 32;
    } else if (e.deltaMode === 2) {
      dy *= window.innerHeight;
    }
    return dy;
  }

  function canNoPageTargetScroll(target, dy) {
    if (!target || typeof target.closest !== 'function') return false;
    var noPageRoot = target.closest('[data-no-page]');
    if (!noPageRoot) return false;

    // Sliders / range inputs inside data-no-page always handle their own wheel input
    if (target.matches('input[type="range"], [role="slider"]')) {
      return true;
    }

    var el = target;
    while (el && el !== document.body && el !== document.documentElement) {
      var style = window.getComputedStyle(el);
      var oy = style.overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) {
          return true;
        }
        if (dy < 0 && el.scrollTop > 1) {
          return true;
        }
      }
      if (el === noPageRoot) break;
      el = el.parentElement;
    }
    return false;
  }

  function setupWheel() {
    window.addEventListener(
      'wheel',
      function (e) {
        // Overlays open -> paging disabled, allow modal scrolling
        if (isOverlayOpen()) return;

        var dy = normalizeWheelDeltaY(e);
        var absDelta = Math.abs(dy);

        // Allow scrollable data-no-page widgets to scroll normally in their direction
        if (canNoPageTargetScroll(e.target, dy)) {
          return;
        }

        var now = performance.now();
        var quietElapsed = now - lastWheelTime;
        var isClearlyLarger = absDelta >= 12 && absDelta > lastWheelDelta * 1.6 + 8;

        // Clear inertia gate after 120ms quiet or a clearly larger deliberate delta
        if (inertiaGateActive && !isPagingLocked(now)) {
          if (quietElapsed >= WHEEL_QUIET_MS || isClearlyLarger) {
            inertiaGateActive = false;
          }
        }

        var cur = getCurrentSlide();

        // Data-scroll-free tall slide exception (e.g. s02)
        if (cur && cur.hasAttribute('data-scroll-free')) {
          if (isPagingLocked(now)) {
            e.preventDefault();
            lastWheelTime = now;
            lastWheelDelta = absDelta;
            return;
          }

          var bounds = getFreeSlideBounds(cur);
          var eps = 2;
          var y = window.scrollY;
          var atTop = y <= bounds.top + eps;
          var atBottom = y >= bounds.bottom - eps;

          // Inside inner scroll range -> allow native scroll, clamped at boundaries
          if (dy > 0 && !atBottom) {
            if (y + dy > bounds.bottom) {
              e.preventDefault();
              window.scrollTo(0, bounds.bottom);
              updateTopProgress();
            }
            // Mark momentum so hitting the edge doesn't immediately fling into next slide
            inertiaGateActive = true;
            lastWheelTime = now;
            lastWheelDelta = absDelta;
            return;
          }
          if (dy < 0 && !atTop) {
            if (y + dy < bounds.top) {
              e.preventDefault();
              window.scrollTo(0, bounds.top);
              updateTopProgress();
            }
            inertiaGateActive = true;
            lastWheelTime = now;
            lastWheelDelta = absDelta;
            return;
          }

          // At boundary trying to exit data-scroll-free: must preventDefault and require fresh gesture
          e.preventDefault();
          lastWheelTime = now;
          lastWheelDelta = absDelta;

          if (absDelta < WHEEL_MIN_DELTA) return;
          if (inertiaGateActive && quietElapsed < WHEEL_QUIET_MS && !isClearlyLarger) {
            return;
          }
          inertiaGateActive = false;
          stepSlide(dy > 0 ? 1 : -1, false);
          return;
        }

        // Standard strict paging slide: always preventDefault
        e.preventDefault();

        if (isPagingLocked(now)) {
          lastWheelTime = now;
          lastWheelDelta = absDelta;
          return;
        }

        if (absDelta < WHEEL_MIN_DELTA) {
          lastWheelTime = now;
          lastWheelDelta = absDelta;
          return;
        }

        if (inertiaGateActive) {
          lastWheelTime = now;
          lastWheelDelta = absDelta;
          return;
        }

        lastWheelTime = now;
        lastWheelDelta = absDelta;
        stepSlide(dy > 0 ? 1 : -1, false);
      },
      { passive: false }
    );
  }

  function setupTouch() {
    window.addEventListener(
      'touchstart',
      function (e) {
        if (!e.touches || e.touches.length !== 1) return;
        touchStartY = e.touches[0].clientY;
        touchStartX = e.touches[0].clientX;
        touchStartTime = performance.now();
        touchTarget = e.target;
        touchHandled = false;
      },
      { passive: true }
    );

    window.addEventListener(
      'touchmove',
      function (e) {
        if (isOverlayOpen() || !e.touches || e.touches.length !== 1) return;

        var curY = e.touches[0].clientY;
        var curX = e.touches[0].clientX;
        var dy = touchStartY - curY; // > 0 means swiping up (scroll down / next)
        var dx = touchStartX - curX;

        if (canNoPageTargetScroll(touchTarget, dy)) return;

        var cur = getCurrentSlide();
        if (cur && cur.hasAttribute('data-scroll-free')) {
          var bounds = getFreeSlideBounds(cur);
          var eps = 2;
          var y = window.scrollY;
          if ((dy > 0 && y < bounds.bottom - eps) || (dy < 0 && y > bounds.top + eps)) {
            return;
          }
        }

        if (Math.abs(dy) >= Math.abs(dx)) {
          e.preventDefault();
        }

        if (touchHandled || isPagingLocked(performance.now())) return;

        if (Math.abs(dy) > TOUCH_SWIPE_PX && Math.abs(dy) > Math.abs(dx)) {
          touchHandled = true;
          stepSlide(dy > 0 ? 1 : -1, false);
        }
      },
      { passive: false }
    );

    window.addEventListener(
      'touchend',
      function (e) {
        if (isOverlayOpen() || touchHandled || !e.changedTouches || !e.changedTouches.length) return;
        if (isPagingLocked(performance.now())) return;

        var endY = e.changedTouches[0].clientY;
        var endX = e.changedTouches[0].clientX;
        var dy = touchStartY - endY;
        var dx = touchStartX - endX;
        var dt = performance.now() - touchStartTime;

        if (canNoPageTargetScroll(touchTarget, dy)) return;

        var cur = getCurrentSlide();
        if (cur && cur.hasAttribute('data-scroll-free')) {
          var bounds = getFreeSlideBounds(cur);
          var eps = 2;
          var y = window.scrollY;
          if ((dy > 0 && y < bounds.bottom - eps) || (dy < 0 && y > bounds.top + eps)) {
            return;
          }
        }

        var isFastFlick = Math.abs(dy) > 20 && dt < 220;
        if ((Math.abs(dy) > TOUCH_SWIPE_PX || isFastFlick) && Math.abs(dy) > Math.abs(dx)) {
          touchHandled = true;
          stepSlide(dy > 0 ? 1 : -1, false);
        }
      },
      { passive: true }
    );
  }

  function setupSafetyAndResize() {
    window.addEventListener(
      'scroll',
      function () {
        updateTopProgress();
        if (isAnimating) return;

        if (safetyTimer) window.clearTimeout(safetyTimer);
        safetyTimer = window.setTimeout(function () {
          safetyTimer = null;
          if (isAnimating || isOverlayOpen()) return;
          var cur = getCurrentSlide();
          if (!cur) return;

          if (cur.hasAttribute('data-scroll-free')) {
            var bounds = getFreeSlideBounds(cur);
            if (window.scrollY < bounds.top - 2) {
              window.scrollTo(0, bounds.top);
            } else if (window.scrollY > bounds.bottom + 2) {
              window.scrollTo(0, bounds.bottom);
            }
            return;
          }

          if (Math.abs(window.scrollY - cur.offsetTop) > 2) {
            var visible = getVisibleSlides();
            var bestIdx = currentIndex;
            var bestDist = Infinity;
            visible.forEach(function (s, i) {
              var d = Math.abs(window.scrollY - s.offsetTop);
              if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
              }
            });
            goTo(bestIdx);
          }
        }, SAFETY_DELAY_MS);
      },
      { passive: true }
    );

    window.addEventListener('resize', function () {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        resizeTimer = null;
        var cur = getCurrentSlide();
        if (!cur) return;
        if (cur.hasAttribute('data-scroll-free')) {
          var bounds = getFreeSlideBounds(cur);
          var clampedY = Math.max(bounds.top, Math.min(bounds.bottom, window.scrollY));
          window.scrollTo(0, clampedY);
          updateTopProgress();
        } else {
          goTo(currentIndex, { instant: true });
        }
        if (debugMode && cur) {
          checkSlideFit(cur, true);
        }
      }, 60);
    });
  }

  function toggleLiteMode() {
    var prevEl = getCurrentSlide();
    var prevAllIdx = prevEl ? allSlides.indexOf(prevEl) : 0;

    liteMode = !liteMode;
    document.documentElement.classList.toggle('lite-mode', liteMode);
    updateSectionNumbers();

    var visible = getVisibleSlides();
    var nextIdx = 0;
    if (prevEl) {
      var found = visible.indexOf(prevEl);
      if (found >= 0) {
        nextIdx = found;
      } else {
        // Current slide was optional and just got hidden; jump to nearest visible slide
        var after = visible.findIndex(function (s) {
          return allSlides.indexOf(s) > prevAllIdx;
        });
        nextIdx = after >= 0 ? after : visible.length - 1;
      }
    }

    goTo(nextIdx, { instant: true });
    announce(liteMode ? 'Lite mode enabled: optional slides hidden' : 'Lite mode disabled: all ' + allSlides.length + ' slides shown');
  }

  function toggleOverview(forceState) {
    if (!overviewOverlayEl) return;
    var show = typeof forceState === 'boolean' ? forceState : overviewOverlayEl.hidden;
    if (show && helpOverlayEl && !helpOverlayEl.hidden) {
      helpOverlayEl.hidden = true;
    }
    overviewOverlayEl.hidden = !show;
    if (show) {
      var curCard = overviewOverlayEl.querySelector('.overview-card.is-current') ||
        overviewOverlayEl.querySelector('.overview-card:not([hidden])');
      if (curCard) curCard.focus();
    }
  }

  function toggleHelp(forceState) {
    if (!helpOverlayEl) return;
    var show = typeof forceState === 'boolean' ? forceState : helpOverlayEl.hidden;
    if (show && overviewOverlayEl && !overviewOverlayEl.hidden) {
      overviewOverlayEl.hidden = true;
    }
    helpOverlayEl.hidden = !show;
    if (show) {
      var closeBtn = helpOverlayEl.querySelector('[data-close-help]');
      if (closeBtn) closeBtn.focus();
    }
  }

  function toggleSpeakerCues(forceState) {
    if (!speakerCueEl) return;
    var show = typeof forceState === 'boolean' ? forceState : speakerCueEl.hidden;
    speakerCueEl.hidden = !show;
    if (show) updateSpeakerCues();
  }

  function toggleExplain(forceState) {
    var hide = typeof forceState === 'boolean'
      ? !forceState
      : !document.documentElement.classList.contains('hide-explain');
    document.documentElement.classList.toggle('hide-explain', hide);
    announce(hide ? 'Explanation panels hidden' : 'Explanation panels shown');
    if (debugMode) {
      var cur = getCurrentSlide();
      if (cur) checkSlideFit(cur, true);
    }
  }

  function closeOverlays() {
    var closed = false;
    if (helpOverlayEl && !helpOverlayEl.hidden) {
      helpOverlayEl.hidden = true;
      closed = true;
    }
    if (overviewOverlayEl && !overviewOverlayEl.hidden) {
      overviewOverlayEl.hidden = true;
      closed = true;
    }
    return closed;
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(function () {});
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  }

  function clearNumBuffer() {
    numBuffer = '';
    if (numTimer) {
      window.clearTimeout(numTimer);
      numTimer = null;
    }
    if (jumpIndicatorEl) {
      jumpIndicatorEl.hidden = true;
      jumpIndicatorEl.textContent = '';
    }
  }

  function commitNumJump() {
    if (!numBuffer) return;
    var n = parseInt(numBuffer, 10);
    clearNumBuffer();
    if (isNaN(n)) return;
    var visible = getVisibleSlides();
    if (n >= 0 && n < visible.length) {
      goTo(n);
    }
  }

  function isFormOrInteractiveFocused() {
    var el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return false;
    if (el.isContentEditable) return true;
    var tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
      return true;
    }
    var role = el.getAttribute('role');
    if (role === 'switch' || role === 'slider' || role === 'spinbutton' || role === 'button' || role === 'tab') {
      return true;
    }
    return false;
  }

  function isTextInputFocused() {
    var el = document.activeElement;
    if (!el) return false;
    if (el.isContentEditable) return true;
    var tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag === 'INPUT') {
      var type = (el.type || 'text').toLowerCase();
      return type !== 'checkbox' && type !== 'radio' && type !== 'button' && type !== 'submit';
    }
    return false;
  }

  function setupKeyboard() {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        clearNumBuffer();
        if (closeOverlays()) {
          e.preventDefault();
          return;
        }
        if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) {
          document.activeElement.blur();
          e.preventDefault();
        }
        return;
      }

      if (isTextInputFocused()) return;

      var overlayOpen = isOverlayOpen();

      if (e.key === '?') {
        e.preventDefault();
        toggleHelp();
        return;
      }
      if ((e.key === 'g' || e.key === 'G') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleOverview();
        return;
      }
      if (overlayOpen) return;

      if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleLiteMode();
        return;
      }
      if ((e.key === 's' || e.key === 'S') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleSpeakerCues();
        return;
      }
      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (window.StickyNotes) {
          window.StickyNotes.toggleOnSlide(getCurrentSlide());
        }
        return;
      }
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if ((e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleExplain();
        return;
      }

      if (isFormOrInteractiveFocused()) {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        clearNumBuffer();
        stepSlide(1, true);
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        clearNumBuffer();
        stepSlide(-1, true);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        clearNumBuffer();
        stepSlide(1, false);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        clearNumBuffer();
        stepSlide(-1, false);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        clearNumBuffer();
        stepSlide(e.shiftKey ? -1 : 1, true);
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        clearNumBuffer();
        goTo(0);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        clearNumBuffer();
        var visible = getVisibleSlides();
        if (visible.length) goTo(visible.length - 1);
        return;
      }

      if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (numBuffer.length < 2) {
          numBuffer += e.key;
        } else {
          numBuffer = e.key;
        }
        if (jumpIndicatorEl) {
          jumpIndicatorEl.textContent = 'GOTO: ' + numBuffer + '_';
          jumpIndicatorEl.hidden = false;
        }
        if (numTimer) window.clearTimeout(numTimer);
        numTimer = window.setTimeout(clearNumBuffer, 1800);
        return;
      }
      if (e.key === 'Enter' && numBuffer) {
        e.preventDefault();
        commitNumJump();
      }
    });
  }

  function setupDemoControlsInHelp() {
    if (!helpOverlayEl) return;
    helpOverlayEl.querySelectorAll('[data-demo-switch]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('aria-checked') !== 'true';
        btn.setAttribute('aria-checked', next ? 'true' : 'false');
        var stateEl = btn.parentElement.querySelector('.switch-state');
        if (stateEl) stateEl.textContent = next ? '1' : '0';
      });
    });

    var demoChips = helpOverlayEl.querySelectorAll('[data-demo-step]');
    demoChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        demoChips.forEach(function (c) { c.removeAttribute('aria-current'); });
        chip.setAttribute('aria-current', 'step');
      });
    });
  }

  function renderSimFallback(container, svgMarkup, message) {
    if (!container) return;
    var box = document.createElement('div');
    box.className = 'sim-fallback';

    var msg = document.createElement('p');
    msg.className = 'sim-fallback-msg';
    msg.textContent = message || 'Sim unavailable — see static figure';
    box.appendChild(msg);

    if (svgMarkup) {
      var fig = document.createElement('div');
      fig.className = 'fig';
      fig.innerHTML = svgMarkup;
      box.appendChild(fig);
    }

    container.innerHTML = '';
    container.appendChild(box);
  }

  function init() {
    document.documentElement.classList.add('js-ready');

    allSlides = Array.prototype.slice.call(document.querySelectorAll('section.slide'));
    topProgressEl = document.getElementById('top-progress');
    overviewOverlayEl = document.getElementById('overview-overlay');
    overviewGridEl = document.getElementById('overview-grid');
    helpOverlayEl = document.getElementById('help-overlay');
    speakerCueEl = document.getElementById('speaker-cues');
    speakerCueBodyEl = document.getElementById('speaker-cues-body');
    speakerCueTitleEl = document.getElementById('speaker-cues-title');
    jumpIndicatorEl = document.getElementById('jump-indicator');
    ariaLiveEl = document.getElementById('aria-live-region');
    reduceMotionBtn = document.getElementById('reduce-motion-toggle');
    reduceMotionStateEl = document.getElementById('reduce-motion-state');

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setReduceMotion(true);
    }
    if (reduceMotionBtn) {
      reduceMotionBtn.addEventListener('click', function () {
        var next = !document.documentElement.classList.contains('reduce-motion');
        setReduceMotion(next);
      });
    }

    document.querySelectorAll('[data-close-overview]').forEach(function (btn) {
      btn.addEventListener('click', function () { toggleOverview(false); });
    });
    document.querySelectorAll('[data-close-help]').forEach(function (btn) {
      btn.addEventListener('click', function () { toggleHelp(false); });
    });
    document.querySelectorAll('[data-close-cues]').forEach(function (btn) {
      btn.addEventListener('click', function () { toggleSpeakerCues(false); });
    });

    buildProgressDots();
    buildOverviewGrid();
    updateSectionNumbers();
    setupDemoControlsInHelp();

    if (window.StickyNotes) {
      window.StickyNotes.initAll();
    }

    // Initial deep-link routing via goTo(..., { instant: true })
    var initialHash = (window.location.hash || '').replace('#', '');
    var visible = getVisibleSlides();
    var initialIdx = initialHash ? visible.findIndex(function (s) { return s.id === initialHash; }) : -1;
    if (initialIdx >= 0) {
      goTo(initialIdx, { instant: true });
      window.requestAnimationFrame(function () {
        goTo(initialIdx, { instant: true });
      });
    } else if (visible.length) {
      goTo(0, { instant: true });
    }

    window.setTimeout(function () {
      readyForHashSync = true;
      updateUIState();
    }, 60);

    window.addEventListener('hashchange', function () {
      var id = (window.location.hash || '').replace('#', '');
      var vis = getVisibleSlides();
      var idx = id ? vis.findIndex(function (s) { return s.id === id; }) : -1;
      if (idx >= 0) {
        goTo(idx, { instant: true });
      }
    });

    setupSlideObserver();
    setupWheel();
    setupTouch();
    setupKeyboard();
    setupSafetyAndResize();

    if (debugMode) {
      window.setTimeout(function () {
        var cur = getCurrentSlide();
        if (cur) {
          checkSlideFit(cur, true);
          checkSlideText(cur, 'default', true);
        }
      }, 250);
    }
  }

  function describeEl(el) {
    var sel = el.tagName.toLowerCase();
    if (el.id) sel += '#' + el.id;
    if (el.classList && el.classList.length) {
      sel += '.' + Array.prototype.slice.call(el.classList).slice(0, 2).join('.');
    }
    return sel;
  }

  function checkSlideFit(slide, applyOutline) {
    if (!slide) return [];
    var offenders = [];
    var isTallStacked = slide.classList.contains('slide--tall') && slide.classList.contains('s02--stacked');
    if (isTallStacked) return offenders;

    var container = slide.classList.contains('slide--tall')
      ? slide.querySelector('.slide-sticky-stage')
      : slide;
    if (!container) return offenders;

    var cStyle = window.getComputedStyle(container);
    if (cStyle.display === 'none') return offenders;

    var cRect = container.getBoundingClientRect();
    var boxLeft = cRect.left + parseFloat(cStyle.paddingLeft || 0);
    var boxRight = cRect.right - parseFloat(cStyle.paddingRight || 0);
    var boxTop = cRect.top + parseFloat(cStyle.paddingTop || 0);
    var boxBottom = cRect.bottom - parseFloat(cStyle.paddingBottom || 0);
    var tol = 1.5;

    // Clear prior outlines on this slide
    if (applyOutline) {
      slide.querySelectorAll('.debug-overflow-offender').forEach(function (n) {
        n.classList.remove('debug-overflow-offender');
      });
    }

    var body = slide.querySelector('.slide-body');
    if (!body) return offenders;

    // Temporarily ensure [data-reveal] elements are measured at rest
    var unrevealed = [];
    body.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach(function (n) {
      unrevealed.push({ el: n, tr: n.style.transition, cls: 'is-revealed' });
      n.style.transition = 'none';
      n.classList.add('is-revealed');
    });
    body.querySelectorAll('.sticky:not(.is-dropped)').forEach(function (n) {
      unrevealed.push({ el: n, tr: n.style.transition, cls: 'is-dropped' });
      n.style.transition = 'none';
      n.classList.add('is-dropped');
    });
    if (unrevealed.length) void body.offsetHeight;

    var nodes = body.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.hidden) continue;
      if (el.classList.contains('tooltip') && !el.classList.contains('is-open')) continue;
      if (el.closest && el.closest('.s02-scene:not(.is-scene-active)') && !slide.classList.contains('s02--stacked')) {
        continue;
      }

      var st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;

      var r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;

      var overTop = Math.round((boxTop - r.top) * 10) / 10;
      var overRight = Math.round((r.right - boxRight) * 10) / 10;
      var overBottom = Math.round((r.bottom - boxBottom) * 10) / 10;
      var overLeft = Math.round((boxLeft - r.left) * 10) / 10;

      if (overTop > tol || overRight > tol || overBottom > tol || overLeft > tol) {
        var sel = describeEl(el);
        var info = {
          slide: slide.id,
          selector: sel,
          overflow: {
            top: Math.max(0, overTop),
            right: Math.max(0, overRight),
            bottom: Math.max(0, overBottom),
            left: Math.max(0, overLeft)
          }
        };
        offenders.push(info);
        if (applyOutline) {
          el.classList.add('debug-overflow-offender');
          console.warn('[FitCheck]', slide.id, sel, info.overflow);
        }
      }
    }

    unrevealed.forEach(function (item) {
      item.el.classList.remove(item.cls || 'is-revealed');
      item.el.style.transition = item.tr;
    });

    return offenders;
  }

  window.checkFit = function () {
    var savedIdx = currentIndex;
    var savedY = window.scrollY;
    var wasReadyForHash = readyForHashSync;
    readyForHashSync = false;

    var allOffenders = [];
    var visible = getVisibleSlides();

    visible.forEach(function (slide, idx) {
      goTo(idx, { instant: true });
      var mod = window.Slides[slide.id];
      if (mod && typeof mod.init === 'function' && !initializedSet.has(slide.id)) {
        initializedSet.add(slide.id);
        try { mod.init(slide); } catch (err) {}
      }
      void slide.offsetHeight;

      if (slide.hasAttribute('data-scroll-free') && !slide.classList.contains('s02--stacked')) {
        var range = Math.max(slide.offsetHeight - window.innerHeight, 1);
        var checkpoints = [
          { name: 'SceneA', p: 0 },
          { name: 'SceneB', p: 0.65 },
          { name: 'SceneC', p: 0.9 }
        ];
        checkpoints.forEach(function (cp) {
          window.scrollTo(0, slide.offsetTop + Math.round(cp.p * range));
          if (mod && typeof mod.resume === 'function') mod.resume();
          void slide.offsetHeight;
          var list = checkSlideFit(slide, debugMode);
          list.forEach(function (o) {
            o.scene = cp.name;
            allOffenders.push(o);
          });
        });
      } else {
        var list = checkSlideFit(slide, debugMode);
        list.forEach(function (o) { allOffenders.push(o); });
      }
    });

    goTo(savedIdx, { instant: true });
    window.scrollTo(0, savedY);
    var savedSlide = visible[savedIdx];
    if (savedSlide && window.Slides[savedSlide.id] && typeof window.Slides[savedSlide.id].resume === 'function') {
      window.Slides[savedSlide.id].resume();
    }
    readyForHashSync = wasReadyForHash;
    updateUIState();
    return allOffenders;
  };

  /* ------------------------------------------------------------------------
     window.checkText() — Step 1 Global SVG & HTML Text-Fit Diagnostic (?debug=1)
     Rules:
       a: SVG <text> intersects another <text> in the same SVG
       b: SVG <text data-box="rectId"> overflows rect minus 4px padding
       c: SVG <text> intersects wire <line>/<path>/<polyline> (unless data-wire-owner or data-label-gutter; ignores data-decor)
       d: HTML text overflows clientWidth/clientHeight or crosses ancestor .panel/.slide-body
       e: Rendered text smaller than 16px at 1920x1080 design scale
     ------------------------------------------------------------------------ */
  function segIntersectsRect(x1, y1, x2, y2, r) {
    var left = r.left + 1.5;
    var right = r.right - 1.5;
    var top = r.top + 1.5;
    var bottom = r.bottom - 1.5;
    if (right <= left || bottom <= top) return false;
    var t0 = 0;
    var t1 = 1;
    var dx = x2 - x1;
    var dy = y2 - y1;
    var checks = [
      [-dx, x1 - left],
      [dx, right - x1],
      [-dy, y1 - top],
      [dy, bottom - y1]
    ];
    for (var i = 0; i < 4; i++) {
      var p = checks[i][0];
      var q = checks[i][1];
      if (Math.abs(p) < 1e-6) {
        if (q < 0) return false;
      } else {
        var t = q / p;
        if (p < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return t0 <= t1;
  }

  function rectsIntersectTol(a, b, tol) {
    return !(
      a.right <= b.left + tol ||
      a.left >= b.right - tol ||
      a.bottom <= b.top + tol ||
      a.top >= b.bottom - tol
    );
  }

  function isElementVisibleForTextCheck(el, slide) {
    if (!el || el.hidden) return false;
    if (el.closest && el.closest('[hidden]')) return false;
    if (el.closest && el.closest('.tooltip:not(.is-open)')) return false;
    if (el.closest && el.closest('.s02-scene:not(.is-scene-active)') && !slide.classList.contains('s02--stacked')) {
      return false;
    }
    if (el.closest && el.closest('.s04-stage-group:not(.is-active)')) {
      return false;
    }
    var st = window.getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) {
      return false;
    }
    return true;
  }

  function getScreenSegments(geom, svgRoot) {
    var ctm = geom.getScreenCTM();
    if (!ctm || !svgRoot) return [];
    var pt = svgRoot.createSVGPoint();
    function xform(x, y) {
      pt.x = x;
      pt.y = y;
      var s = pt.matrixTransform(ctm);
      return [s.x, s.y];
    }
    var tag = geom.tagName.toLowerCase();
    var segs = [];
    if (tag === 'line') {
      var p1 = xform(parseFloat(geom.getAttribute('x1') || 0), parseFloat(geom.getAttribute('y1') || 0));
      var p2 = xform(parseFloat(geom.getAttribute('x2') || 0), parseFloat(geom.getAttribute('y2') || 0));
      segs.push([p1[0], p1[1], p2[0], p2[1]]);
    } else if (tag === 'polyline' && geom.points) {
      var prev = null;
      for (var i = 0; i < geom.points.numberOfItems; i++) {
        var gp = geom.points.getItem(i);
        var sp = xform(gp.x, gp.y);
        if (prev) segs.push([prev[0], prev[1], sp[0], sp[1]]);
        prev = sp;
      }
    } else if (tag === 'path' && typeof geom.getTotalLength === 'function') {
      try {
        var len = geom.getTotalLength();
        if (len > 0) {
          var steps = Math.max(4, Math.min(36, Math.ceil(len / 12)));
          var lastPt = null;
          for (var s = 0; s <= steps; s++) {
            var lp = geom.getPointAtLength((len * s) / steps);
            var wp = xform(lp.x, lp.y);
            if (lastPt) segs.push([lastPt[0], lastPt[1], wp[0], wp[1]]);
            lastPt = wp;
          }
        }
      } catch (e) {}
    }
    return segs;
  }

  function checkSlideText(slide, stateLabel, applyOutline) {
    if (!slide) return [];
    var offenders = [];
    var isTallStacked = slide.classList.contains('slide--tall') && slide.classList.contains('s02--stacked');
    if (isTallStacked) return offenders;

    var body = slide.querySelector('.slide-body');
    if (!body) return offenders;

    var unrevealed = [];
    body.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach(function (n) {
      unrevealed.push({ el: n, tr: n.style.transition, cls: 'is-revealed' });
      n.style.transition = 'none';
      n.classList.add('is-revealed');
    });
    body.querySelectorAll('.sticky:not(.is-dropped)').forEach(function (n) {
      unrevealed.push({ el: n, tr: n.style.transition, cls: 'is-dropped' });
      n.style.transition = 'none';
      n.classList.add('is-dropped');
    });
    if (unrevealed.length) void body.offsetHeight;

    var vwScale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    if (!vwScale || vwScale <= 0) vwScale = 1;

    function record(el, rule, detail) {
      var sel = describeEl(el);
      offenders.push({
        slide: slide.id,
        state: stateLabel || 'default',
        rule: rule,
        selector: sel,
        detail: detail || ''
      });
      if (applyOutline) {
        el.classList.add('debug-text-offender');
        console.warn('[TextCheck:' + rule + ']', slide.id, '(' + (stateLabel || 'default') + ')', sel, detail || '');
      }
    }

    /* Check all SVGs inside .slide-body */
    var svgs = body.querySelectorAll('svg');
    for (var sIdx = 0; sIdx < svgs.length; sIdx++) {
      var svg = svgs[sIdx];
      if (!isElementVisibleForTextCheck(svg, slide)) continue;
      var svgRect = svg.getBoundingClientRect();
      if (svgRect.width <= 0 || svgRect.height <= 0) continue;

      var vb = svg.viewBox && svg.viewBox.baseVal;
      var svgScale = (vb && vb.width > 0) ? (svgRect.width / vb.width) : 1;

      var texts = Array.prototype.slice.call(svg.querySelectorAll('text')).filter(function (t) {
        if (!isElementVisibleForTextCheck(t, slide)) return false;
        if (!t.textContent || !t.textContent.trim()) return false;
        var tr = t.getBoundingClientRect();
        return tr.width > 0.5 && tr.height > 0.5;
      });

      var textInfos = texts.map(function (t) {
        var r = t.getBoundingClientRect();
        var bb = null;
        try { bb = t.getBBox(); } catch (e) {}
        return { el: t, rect: r, bbox: bb };
      });

      /* Rule (a): text-vs-text intersection in same SVG */
      for (var i = 0; i < textInfos.length; i++) {
        for (var j = i + 1; j < textInfos.length; j++) {
          if (rectsIntersectTol(textInfos[i].rect, textInfos[j].rect, 1.5)) {
            record(textInfos[i].el, 'a', 'overlaps ' + describeEl(textInfos[j].el) + ' "' + textInfos[i].el.textContent.trim().slice(0, 24) + '" / "' + textInfos[j].el.textContent.trim().slice(0, 24) + '"');
          }
        }
      }

      /* Collect wires once per SVG for rule (c) */
      var wireGeoms = Array.prototype.slice.call(svg.querySelectorAll('line, path, polyline')).filter(function (g) {
        if (!isElementVisibleForTextCheck(g, slide)) return false;
        if (g.hasAttribute('data-decor') || (g.closest && g.closest('[data-decor]'))) return false;
        if (g.closest && g.closest('[data-label-gutter]')) return false;
        var gst = window.getComputedStyle(g);
        if (!gst.stroke || gst.stroke === 'none' || parseFloat(gst.strokeWidth || 0) <= 0) return false;
        return true;
      }).map(function (g) {
        return {
          el: g,
          owner: g.getAttribute('data-wire-owner') || (g.closest && g.closest('[data-wire-owner]') ? g.closest('[data-wire-owner]').getAttribute('data-wire-owner') : null),
          segs: getScreenSegments(g, svg)
        };
      });

      for (var ti = 0; ti < textInfos.length; ti++) {
        var info = textInfos[ti];
        var tEl = info.el;

        /* Rule (b): data-box check */
        var boxId = tEl.getAttribute('data-box');
        if (boxId && info.bbox) {
          var rectEl = (svg.getElementById ? svg.getElementById(boxId) : null) || document.getElementById(boxId);
          if (rectEl) {
            var rb = null;
            try { rb = rectEl.getBBox(); } catch (e) {}
            if (rb && rb.width > 0) {
              var tb = info.bbox;
              var padTol = 3.5; /* 4px minus 0.5px tolerance */
              if (
                tb.x < rb.x + padTol ||
                tb.y < rb.y + padTol ||
                tb.x + tb.width > rb.x + rb.width - padTol ||
                tb.y + tb.height > rb.y + rb.height - padTol
              ) {
                record(tEl, 'b', 'overflows data-box="' + boxId + '" ("' + tEl.textContent.trim().slice(0, 24) + '")');
              }
            }
          }
        }

        /* Rule (c): text-vs-wire intersection */
        var inGutter = tEl.hasAttribute('data-label-gutter') || (tEl.closest && tEl.closest('[data-label-gutter]')) || tEl.hasAttribute('data-decor');
        if (!inGutter) {
          var tId = tEl.id || '';
          for (var wi = 0; wi < wireGeoms.length; wi++) {
            var wg = wireGeoms[wi];
            if (tId && wg.owner === tId) continue;
            var hit = false;
            for (var si = 0; si < wg.segs.length; si++) {
              var sg = wg.segs[si];
              if (segIntersectsRect(sg[0], sg[1], sg[2], sg[3], info.rect)) {
                hit = true;
                break;
              }
            }
            if (hit) {
              record(tEl, 'c', 'crosses wire ' + describeEl(wg.el) + ' ("' + tEl.textContent.trim().slice(0, 24) + '")');
              break;
            }
          }
        }

        /* Rule (e): rendered size >= 16px normalized to 1920x1080 */
        var rawFs = parseFloat(tEl.getAttribute('font-size') || window.getComputedStyle(tEl).fontSize || 0);
        if (rawFs > 0) {
          var normFs = (rawFs * svgScale) / vwScale;
          if (normFs < 15.6) {
            record(tEl, 'e', 'SVG normalized fontSize=' + normFs.toFixed(1) + 'px (<16px at 1080p) for "' + tEl.textContent.trim().slice(0, 24) + '"');
          }
        }
      }
    }

    /* Rules (d) & (e) for HTML text elements inside .slide-body */
    var htmlEls = body.querySelectorAll('h1,h2,h3,h4,p,li,th,td,dt,dd,button,label,a,span,figcaption,.tag,.callout-rule,.switch-state,.panel,.explain');
    var bodyRect = body.getBoundingClientRect();
    var bodySt = window.getComputedStyle(body);
    var bodyBounds = {
      left: bodyRect.left + parseFloat(bodySt.paddingLeft || 0),
      right: bodyRect.right - parseFloat(bodySt.paddingRight || 0),
      top: bodyRect.top + parseFloat(bodySt.paddingTop || 0),
      bottom: bodyRect.bottom - parseFloat(bodySt.paddingBottom || 0)
    };

    for (var hi = 0; hi < htmlEls.length; hi++) {
      var hel = htmlEls[hi];
      if (hel.tagName.toLowerCase() === 'svg' || (hel.closest && hel.closest('svg'))) continue;
      if (hel.classList && hel.classList.contains('sr-only')) continue;
      if (!isElementVisibleForTextCheck(hel, slide)) continue;

      var hr = hel.getBoundingClientRect();
      if (hr.width === 0 && hr.height === 0) continue;

      /* Check direct text presence */
      var hasDirectText = false;
      for (var ci = 0; ci < hel.childNodes.length; ci++) {
        if (hel.childNodes[ci].nodeType === 3 && hel.childNodes[ci].textContent.trim().length > 0) {
          hasDirectText = true;
          break;
        }
      }

      /* Rule (d): scroll overflow & crossing .panel / .slide-body border */
      if (hel.clientWidth > 0 && hel.clientHeight > 0) {
        var hst = window.getComputedStyle(hel);
        var clippedY = hst.overflowY && hst.overflowY !== 'visible';
        if (hel.scrollWidth > hel.clientWidth + 2 || (clippedY && hel.scrollHeight > hel.clientHeight + 2)) {
          record(hel, 'd', 'scroll overflow (' + hel.scrollWidth + 'x' + hel.scrollHeight + ' > ' + hel.clientWidth + 'x' + hel.clientHeight + ')');
        }
      }

      var tol = 1.5;
      if (hr.left < bodyBounds.left - tol || hr.right > bodyBounds.right + tol || hr.top < bodyBounds.top - tol || hr.bottom > bodyBounds.bottom + tol) {
        record(hel, 'd', 'crosses .slide-body boundary');
      } else if (hel.parentElement && hel.closest) {
        var panel = hel.closest('.panel, .explain');
        if (panel && panel !== hel && panel.contains(hel)) {
          var pr = panel.getBoundingClientRect();
          if (hr.left < pr.left - tol || hr.right > pr.right + tol || hr.top < pr.top - tol || hr.bottom > pr.bottom + tol) {
            record(hel, 'd', 'crosses ancestor ' + describeEl(panel) + ' border');
          }
        }
      }

      /* Rule (e): HTML rendered fontSize >= 16px */
      if (hasDirectText) {
        var hfs = parseFloat(window.getComputedStyle(hel).fontSize || 0);
        if (hfs > 0 && hfs < 15.8) {
          record(hel, 'e', 'HTML fontSize=' + hfs.toFixed(1) + 'px (<16px) for "' + hel.textContent.trim().slice(0, 24) + '"');
        }
      }
    }

    unrevealed.forEach(function (item) {
      item.el.classList.remove(item.cls || 'is-revealed');
      item.el.style.transition = item.tr;
    });

    return offenders;
  }

  function captureControlState(slide) {
    var activeBtns = Array.prototype.slice.call(
      slide.querySelectorAll('button[aria-selected="true"], button[aria-current="step"], button[aria-pressed="true"], button.is-active, .stepper-chip[aria-current="step"], .switch-control')
    ).map(function (el) {
      return {
        el: el,
        wasSwitchChecked: el.classList.contains('switch-control') ? el.getAttribute('aria-checked') : null
      };
    });
    return activeBtns;
  }

  function restoreControlState(slide, saved) {
    saved.forEach(function (item) {
      if (!item.el || typeof item.el.click !== 'function') return;
      if (item.wasSwitchChecked !== null) {
        if (item.el.getAttribute('aria-checked') !== item.wasSwitchChecked) {
          item.el.click();
        }
      } else {
        item.el.click();
      }
    });
  }

  window.checkText = function (opts) {
    var options = opts || {};
    var applyOutline = typeof options.outline === 'boolean' ? options.outline : debugMode;
    var savedIdx = currentIndex;
    var savedY = window.scrollY;
    var wasReadyForHash = readyForHashSync;
    readyForHashSync = false;

    document.querySelectorAll('.debug-text-offender').forEach(function (n) {
      n.classList.remove('debug-text-offender');
    });

    var allOffenders = [];
    var visible = getVisibleSlides();

    visible.forEach(function (slide, idx) {
      goTo(idx, { instant: true });
      var mod = window.Slides[slide.id];
      if (mod && typeof mod.init === 'function' && !initializedSet.has(slide.id)) {
        initializedSet.add(slide.id);
        try { mod.init(slide); } catch (err) {}
      }
      void slide.offsetHeight;

      if (slide.hasAttribute('data-scroll-free') && !slide.classList.contains('s02--stacked')) {
        var range = Math.max(slide.offsetHeight - window.innerHeight, 1);
        var checkpoints = [
          { name: 'SceneA', p: 0 },
          { name: 'SceneB', p: 0.65 },
          { name: 'SceneC', p: 0.9 }
        ];
        checkpoints.forEach(function (cp) {
          window.scrollTo(0, slide.offsetTop + Math.round(cp.p * range));
          if (mod && typeof mod.resume === 'function') mod.resume();
          void slide.offsetHeight;
          checkSlideText(slide, cp.name, applyOutline).forEach(function (o) { allOffenders.push(o); });
        });
        return;
      }

      var savedControls = captureControlState(slide);
      var tabs = Array.prototype.slice.call(slide.querySelectorAll('[role="tab"]'));

      function checkStepsInCurrentView(prefix) {
        var chips = Array.prototype.slice.call(slide.querySelectorAll('.stepper-chip, [data-step-btn], .s09-step-dot'));
        var visibleChips = chips.filter(function (c) {
          return isElementVisibleForTextCheck(c, slide);
        });
        if (visibleChips.length > 0) {
          visibleChips.forEach(function (chip, ci) {
            chip.click();
            void slide.offsetHeight;
            var lbl = (prefix ? prefix + '/' : '') + 'step:' + (chip.textContent.trim() || ci);
            checkSlideText(slide, lbl, applyOutline).forEach(function (o) { allOffenders.push(o); });
          });
        } else {
          checkSlideText(slide, prefix || 'default', applyOutline).forEach(function (o) { allOffenders.push(o); });
        }
      }

      /* Drive tabs -> mode toggles -> steps cleanly, then restore */
      if (tabs.length > 0) {
        tabs.forEach(function (tab) {
          if (tab.hidden) return;
          tab.click();
          void slide.offsetHeight;
          checkStepsInCurrentView('tab:' + tab.textContent.trim());
        });
      } else {
        var modes = Array.prototype.slice.call(slide.querySelectorAll('[data-mode], [data-view]')).filter(function (b) {
          return b.tagName === 'BUTTON' && isElementVisibleForTextCheck(b, slide);
        });
        if (modes.length > 0) {
          modes.forEach(function (mBtn) {
            mBtn.click();
            void slide.offsetHeight;
            checkStepsInCurrentView('mode:' + mBtn.textContent.trim());
          });
        } else {
          checkStepsInCurrentView('default');
        }
      }

      restoreControlState(slide, savedControls);
      void slide.offsetHeight;
    });

    goTo(savedIdx, { instant: true });
    window.scrollTo(0, savedY);
    var savedSlide = visible[savedIdx];
    if (savedSlide && window.Slides[savedSlide.id] && typeof window.Slides[savedSlide.id].resume === 'function') {
      window.Slides[savedSlide.id].resume();
    }
    readyForHashSync = wasReadyForHash;
    updateUIState();
    return allOffenders;
  };

  window.Deck = {
    goTo: goTo,
    goToSlide: goToSlide,
    nextSlide: function () { stepSlide(1, false); },
    prevSlide: function () { stepSlide(-1, false); },
    toggleLiteMode: toggleLiteMode,
    setReduceMotion: setReduceMotion,
    toggleOverview: toggleOverview,
    toggleHelp: toggleHelp,
    toggleSpeakerCues: toggleSpeakerCues,
    toggleExplain: toggleExplain,
    announce: announce,
    renderSimFallback: renderSimFallback,
    scrollToY: function (y, instant) {
      if (!instant) startPagingLock(performance.now());
      animateScrollTo(y, !!instant);
    },
    getCurrentIndex: function () { return currentIndex; },
    getCurrentSlideId: function () { return currentSlideId; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
