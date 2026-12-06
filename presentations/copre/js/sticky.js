/* ==========================================================================
   "Behind the screen" Sticky Note Component — Section 7.1
   Skeleton uses placeholder text only; real note copy is added in later prompts.
   ========================================================================== */
(function () {
  var ROTATIONS = ['-1.8deg', '1.4deg', '-1.2deg', '1.7deg', '-1.5deg', '1.1deg'];
  var registry = {};
  var observer = null;

  function isReducedMotion() {
    return (
      document.documentElement.classList.contains('reduce-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  function createPlaceholderNote(slideId, index) {
    var num = String(index + 1).padStart(2, '0');
    return {
      id: 'placeholder-' + slideId,
      slide: slideId,
      label: 'BEHIND THE SCREEN · ' + num + '/06',
      question: 'Placeholder question — sticky note copy goes here.',
      answer: 'Placeholder answer — flips via click, Enter/Space, or N.',
      liveTask: ''
    };
  }

  function buildStickyDOM(slotEl, data, rot) {
    slotEl.innerHTML = '';

    var wrapper = document.createElement('div');
    wrapper.className = 'sticky';
    wrapper.style.setProperty('--sticky-rot', rot);
    wrapper.dataset.state = 'question';

    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'sticky-card';
    card.setAttribute('aria-expanded', 'false');
    card.setAttribute('aria-label', 'Behind the screen note: reveal answer');

    var tape = document.createElement('span');
    tape.className = 'sticky-tape';
    tape.textContent = data.label || 'BEHIND THE SCREEN';

    var faceQ = document.createElement('span');
    faceQ.className = 'sticky-face sticky-face--question';

    var qText = document.createElement('span');
    qText.className = 'sticky-question';
    qText.style.display = 'block';
    qText.textContent = data.question;

    var qMeta = document.createElement('span');
    qMeta.className = 'sticky-meta';
    qMeta.innerHTML = '<span class="hint">reveal &#8629;</span><span>[N]</span>';

    faceQ.appendChild(qText);
    faceQ.appendChild(qMeta);

    var faceA = document.createElement('span');
    faceA.className = 'sticky-face sticky-face--answer';
    faceA.hidden = true;

    var aText = document.createElement('span');
    aText.className = 'sticky-answer';
    aText.style.display = 'block';
    aText.textContent = data.answer;
    faceA.appendChild(aText);

    if (data.liveTask) {
      var taskEl = document.createElement('span');
      taskEl.className = 'sticky-live-task';
      taskEl.style.display = 'block';
      taskEl.style.fontFamily = 'var(--font-mono)';
      taskEl.style.fontSize = 'var(--text-caption)';
      taskEl.textContent = data.liveTask;
      faceA.appendChild(taskEl);
    }

    if (data.svgHtml) {
      var svgWrap = document.createElement('span');
      svgWrap.className = 'sticky-visual';
      svgWrap.style.display = 'block';
      svgWrap.innerHTML = data.svgHtml;
      faceA.appendChild(svgWrap);
    }

    var aMeta = document.createElement('span');
    aMeta.className = 'sticky-meta';
    aMeta.innerHTML = '<span>hide &#8629;</span><span>[N]</span>';
    faceA.appendChild(aMeta);

    card.appendChild(tape);
    card.appendChild(faceQ);
    card.appendChild(faceA);
    wrapper.appendChild(card);
    slotEl.appendChild(wrapper);

    card.addEventListener('click', function () {
      toggleSticky(wrapper);
    });

    card.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.stopPropagation();
      }
    });

    return wrapper;
  }

  function applyState(wrapper, showAnswer) {
    var card = wrapper.querySelector('.sticky-card');
    var faceQ = wrapper.querySelector('.sticky-face--question');
    var faceA = wrapper.querySelector('.sticky-face--answer');
    if (!card || !faceQ || !faceA) return;

    wrapper.dataset.state = showAnswer ? 'answer' : 'question';
    faceQ.hidden = showAnswer;
    faceA.hidden = !showAnswer;
    card.setAttribute('aria-expanded', showAnswer ? 'true' : 'false');
    card.setAttribute(
      'aria-label',
      showAnswer ? 'Behind the screen note: return to question' : 'Behind the screen note: reveal answer'
    );
  }

  function toggleSticky(wrapper) {
    if (!wrapper || wrapper.dataset.flipping === 'true') return;
    var showAnswer = wrapper.dataset.state !== 'answer';
    var card = wrapper.querySelector('.sticky-card');

    if (isReducedMotion() || !card) {
      applyState(wrapper, showAnswer);
      return;
    }

    wrapper.dataset.flipping = 'true';
    card.classList.add('is-flipping');

    window.setTimeout(function () {
      applyState(wrapper, showAnswer);
      card.classList.remove('is-flipping');
      window.setTimeout(function () {
        delete wrapper.dataset.flipping;
      }, 175);
    }, 175);
  }

  function setupEntranceObserver() {
    if (observer) observer.disconnect();
    var allSlides = document.querySelectorAll('.slide');
    var targets = [];
    allSlides.forEach(function (slide) {
      if (slide.querySelector('.sticky-slot')) targets.push(slide);
    });

    if (!('IntersectionObserver' in window)) {
      targets.forEach(function (slide) {
        var s = slide.querySelector('.sticky');
        if (s) s.classList.add('is-dropped');
      });
      return;
    }

    observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var coverage = entry.intersectionRect.height / Math.max(window.innerHeight, 1);
          if (entry.isIntersecting && (entry.intersectionRatio >= 0.5 || coverage >= 0.5)) {
            var sticky = entry.target.querySelector('.sticky');
            if (sticky) sticky.classList.add('is-dropped');
          }
        });
      },
      { threshold: [0, 0.5] }
    );

    targets.forEach(function (slide) {
      observer.observe(slide);
    });
  }

  function mount(slotEl, noteData, index) {
    if (!slotEl) return null;
    var slideEl = slotEl.closest('.slide');
    var slideId = slideEl ? slideEl.id : 's00';
    var rot = slotEl.dataset.rot || ROTATIONS[(index || 0) % ROTATIONS.length];
    var data = noteData || createPlaceholderNote(slideId, index || 0);
    return buildStickyDOM(slotEl, data, rot);
  }

  function initAll() {
    var slots = document.querySelectorAll('.sticky-slot');
    slots.forEach(function (slot, idx) {
      var noteId = (slot.dataset.note || '').trim();
      var data = noteId && registry[noteId] ? registry[noteId] : null;
      mount(slot, data, idx);
    });
    setupEntranceObserver();
  }

  function register(notesMap) {
    if (!notesMap) return;
    Object.keys(notesMap).forEach(function (k) {
      registry[k] = notesMap[k];
    });
    initAll();
  }

  function toggleOnSlide(slideEl) {
    if (!slideEl) return false;
    var sticky = slideEl.querySelector('.sticky');
    if (!sticky) return false;
    if (!sticky.classList.contains('is-dropped')) {
      sticky.classList.add('is-dropped');
    }
    toggleSticky(sticky);
    return true;
  }

  window.StickyNotes = {
    initAll: initAll,
    register: register,
    mount: mount,
    toggleOnSlide: toggleOnSlide,
    toggleElement: toggleSticky
  };
})();
