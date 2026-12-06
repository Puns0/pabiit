/* Slide s00 — stub module (populated in its own prompt). */
(function () {
  window.Slides = window.Slides || {};
  window.Slides['s00'] = {
    init: function (el) {
      console.debug('[s00] init', el && el.id);
    },
    pause: function () {
      console.debug('[s00] pause');
    },
    resume: function () {
      console.debug('[s00] resume');
    },
    destroy: function () {
      console.debug('[s00] destroy');
    }
  };
})();
