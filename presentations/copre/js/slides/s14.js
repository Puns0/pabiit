/* Slide s14 — Thank you (closing slide, entrance-only motion via CSS [data-reveal]) */
(function () {
  window.Slides = window.Slides || {};

  var state = {
    initialized: false,
    paused: false
  };

  window.Slides['s14'] = {
    init: function () {
      state.initialized = true;
      state.paused = false;
    },
    pause: function () {
      state.paused = true;
    },
    resume: function () {
      state.paused = false;
    },
    destroy: function () {
      state.initialized = false;
      state.paused = false;
    }
  };
})();
